# Model batch for school-voice

Frozen at 2026-12-16T02:29:59.857649+00:00 on task decb3350eab434e1b1392b2263e337ed057c54a9d75b0fcea38ace8dcbe7ec74.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T02:34:20.415282+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 15 | False | — | E1 15, E2 0, E3 0, E4 0 | 2 | 707107 | 655311 | 2848 | 121.895 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 15 | False | — | E1 15, E2 0, E3 0, E4 0 | 2 | 860545 | 807500 | 3065 | 123.397 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 15 | False | — | E1 15, E2 0, E3 0, E4 0 | 2 | 802133 | 749121 | 3177 | 144.297 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 15 | False | — | E1 15, E2 0, E3 0, E4 0 | 2 | 928242 | 858342 | 3248 | 127.371 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 15 | False | — | E1 15, E2 0, E3 0, E4 0 | 5 | 1517792 | 1406652 | 6269 | 258.734 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 85 | False | — | E1 15, E2 45, E3 25, E4 0 | 2 | 1091148 | 1020286 | 3483 | 141.693 |

PALE counted 5 unhinted runs. Mean 15.0%, 0 full passes. Hinted passes at 100% were 0 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
